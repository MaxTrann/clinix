#!/usr/bin/env bash
# Sao lưu hằng ngày hai volume của staging: CSDL (`db-data`) và tệp đính kèm của chat (`chat-files`).
# Chạy TRÊN MÁY CHỦ STAGING bằng `bash` (đừng dựa vào bit thực thi: file đi qua scp từ Windows). Hướng dẫn đầy đủ: docs/DEPLOY_STAGING.md mục 6.
#
#   bash ~/clinix/backup.sh
#
# Kết quả: hai tệp CÙNG dấu thời gian trong $BACKUP_DIR (quyền thư mục 700, tệp 600):
#   clinix-db-<STAMP>.sql.gz     mysqldump chạy trong container `db` (có CREATE DATABASE, khôi phục vào MySQL trống được ngay)
#   clinix-chat-<STAMP>.tar.gz   toàn bộ /data/chat của container `api`
# Hai tệp phải đi cùng nhau: tin nhắn trỏ tới tệp bằng khoá. Thứ tự: CSDL trước, tệp sau, vì tệp thừa thì vô hại,
# còn tin nhắn trỏ tới tệp chưa được sao lưu thì hỏng.
#
# Một dòng kết quả ở cuối (cron ghi vào backup.log):
#   OK <STAMP> db=<KB> chat=<KB> giu=<số cặp đang giữ>
#   LOI <STAMP> <lý do>          (thoát mã 1; lượt lỗi không để lại tệp nào)
# Script không in mật khẩu hay nội dung dữ liệu. Mật khẩu root MySQL lấy từ môi trường CỦA CONTAINER `db`, không qua dòng lệnh.
#
# Biến môi trường (đều tùy chọn):
#   BACKUP_DIR=$HOME/backups   thư mục đích (đường dẫn tuyệt đối)
#   KEEP_DAYS=7                giữ bản sao lưu bao nhiêu ngày; chỉ dọn sau khi lượt này thành công và không bao giờ dọn hết
#
# CRON (Đại cài bằng tay trên máy chủ, `crontab -e`; script này KHÔNG tự cài cron). Muốn chạy khoảng 02:00 giờ Việt Nam.
# Máy chủ Azure mặc định chạy giờ UTC (kiểm bằng `timedatectl`): 02:00 giờ Việt Nam = 19:00 UTC của ngày hôm trước.
#   máy chủ ở UTC:               0 19 * * * bash /home/clinix/clinix/backup.sh >> "$HOME/backups/backup.log" 2>&1
#   máy chủ ở Asia/Ho_Chi_Minh:  0 2 * * * bash /home/clinix/clinix/backup.sh >> "$HOME/backups/backup.log" 2>&1
# Chạy tay một lần trước khi cài cron: lần đó tạo thư mục ~/backups; chưa có thì dòng ghi log của cron mở không được và script không chạy.
#
# Chỉ ĐỌC dữ liệu staging (mysqldump, tar); không bao giờ ghi hay xóa gì trong CSDL hay volume.
set -euo pipefail
umask 077

# Dấu thời gian theo giờ Việt Nam, dùng chung cho cả hai tệp (và hiện trong backup.log)
STAMP=$(TZ=Asia/Ho_Chi_Minh date +%Y%m%d-%H%M%S)
KEEP_DAYS="${KEEP_DAYS:-7}"

DB_TMP=""
CHAT_TMP=""
DONE=0
REASON=""

# Mọi lối thoát đi qua đây. Chưa xong (lỗi, Ctrl+C, kill) thì xóa tệp tạm CỦA LƯỢT NÀY và in dòng LOI.
# Hai tệp chính chỉ được đổi tên ở bước cuối, sau khi cả hai đã kiểm xong, nên lượt lỗi không bao giờ để lại một nửa cặp.
on_exit() {
  local code=$?
  if [ "$DONE" -ne 1 ]; then
    rm -f -- "$DB_TMP" "$CHAT_TMP"
    echo "LOI $STAMP ${REASON:-loi khong xac dinh (ma thoat $code)}" >&2
  fi
}
trap on_exit EXIT
trap 'REASON="bi ngat boi tin hieu"; exit 1' INT TERM HUP

die() {
  REASON="$*"
  exit 1
}

# Dung lượng làm tròn lên theo KB (tệp có nội dung luôn ≥ 1)
kb() { echo $(((($(wc -c <"$1")) + 1023) / 1024)); }

case "$KEEP_DAYS" in '' | *[!0-9]*) die "KEEP_DAYS phai la so nguyen khong am (dang la '$KEEP_DAYS')" ;; esac
if [ -z "${BACKUP_DIR:-}" ]; then
  [ -n "${HOME:-}" ] || die "khong xac dinh duoc thu muc dich (HOME trong, BACKUP_DIR chua dat)"
  BACKUP_DIR="$HOME/backups"
fi
# Tuyệt đối, vì ngay sau đây script chuyển vào thư mục compose
case "$BACKUP_DIR" in /*) ;; *) die "BACKUP_DIR phai la duong dan tuyet doi (dang la '$BACKUP_DIR')" ;; esac

DB_FILE="$BACKUP_DIR/clinix-db-$STAMP.sql.gz"
CHAT_FILE="$BACKUP_DIR/clinix-chat-$STAMP.tar.gz"
# Tên tạm có PID nên hai lượt chạy không ghi chung một tệp. Vẫn bắt đầu bằng "clinix-": tệp tạm sót lại (bị kill -9) sẽ được dọn theo tuổi
DB_TMP="$DB_FILE.$$.tmp"
CHAT_TMP="$CHAT_FILE.$$.tmp"

cd "$(dirname "$0")" || die "khong vao duoc thu muc compose"

# --- 1. Thư mục đích (kiểm trước khi đụng tới Docker) ---
mkdir -p "$BACKUP_DIR" || die "khong tao duoc thu muc dich $BACKUP_DIR"
chmod 700 "$BACKUP_DIR" || die "khong dat duoc quyen 700 cho $BACKUP_DIR"
[ -w "$BACKUP_DIR" ] || die "thu muc dich $BACKUP_DIR khong ghi duoc"
# Mỗi lúc chỉ một lượt chạy (cron trùng với chạy tay): lượt sau từ chối thay vì ghi chung. flock có sẵn trên Ubuntu; máy không có thì bỏ qua bước này
if command -v flock >/dev/null 2>&1; then
  exec 9>"$BACKUP_DIR/.backup.lock"
  flock -n 9 || die "dang co luot sao luu khac chay"
fi
# Hai lượt chạy nối tiếp trong cùng một giây sẽ trùng tên: lượt sau từ chối thay vì đè lên bản của lượt trước
if [ -e "$DB_FILE" ] || [ -e "$CHAT_FILE" ]; then die "da co ban sao luu cung dau thoi gian $STAMP"; fi

# --- 2. CSDL ---
# Chuỗi trong nháy đơn chạy BÊN TRONG container: $MYSQL_ROOT_PASSWORD, $MYSQL_DATABASE là biến của container `db`, host không thấy giá trị.
# --single-transaction: bản chụp nhất quán mà không khóa bảng (InnoDB). --databases: dump tự có CREATE DATABASE và USE.
docker compose exec -T db sh -c 'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" mysqldump -uroot \
  --single-transaction --routines --triggers --events --hex-blob \
  --default-character-set=utf8mb4 --databases "$MYSQL_DATABASE"' </dev/null |
  gzip >"$DB_TMP" || die "khong dump duoc CSDL (xem loi phia tren; db co dang chay khong)"

# --- 3. Tệp chat ---
# `tar -z` của busybox (node:22-alpine) dùng được; luồng ra stdout nên không ghi gì lên volume.
docker compose exec -T api tar -czf - -C /data/chat . </dev/null >"$CHAT_TMP" ||
  die "khong nen duoc tep chat (xem loi phia tren; api co dang chay khong)"

# --- 4. Kiểm hai tệp tạm rồi mới đổi tên ---
[ -s "$DB_TMP" ] || die "tep CSDL rong"
[ -s "$CHAT_TMP" ] || die "tep chat rong"
gzip -t "$DB_TMP" || die "tep CSDL khong phai gzip hop le"
gzip -t "$CHAT_TMP" || die "tep chat khong phai gzip hop le"
# mysqldump chạy trọn vẹn thì dòng cuối là "-- Dump completed ..." (bắt được tệp bị cắt cụt mà vẫn là gzip hợp lệ)
gzip -dc "$DB_TMP" | tail -n 1 | grep -q '^-- Dump completed' || die "tep CSDL bi cut (khong co dong 'Dump completed')"
gzip -dc "$CHAT_TMP" | tar -tf - >/dev/null || die "tep chat khong doc duoc nhu mot tar"

# Cho hai tệp cùng giờ sửa đổi để dọn theo tuổi không bao giờ cắt đôi một cặp
touch -r "$DB_TMP" "$CHAT_TMP" || die "khong dat duoc gio sua doi cho tep chat"
mv -- "$DB_TMP" "$DB_FILE" || die "khong doi ten duoc tep CSDL"
mv -- "$CHAT_TMP" "$CHAT_FILE" || {
  rm -f -- "$DB_FILE"
  die "khong doi ten duoc tep chat"
}
DB_KB=$(kb "$DB_FILE")
CHAT_KB=$(kb "$CHAT_FILE")

# --- 5. Dọn bản cũ, chỉ sau khi lượt này đã thành công ---
# Đếm trước khi xóa: nếu dọn sẽ xóa hết mọi tệp (đồng hồ máy lệch...) thì không xóa gì và báo lỗi.
ALL=$(find "$BACKUP_DIR" -maxdepth 1 -name 'clinix-*' | wc -l)
OLD=$(find "$BACKUP_DIR" -maxdepth 1 -name 'clinix-*' -mtime +"$KEEP_DAYS" | wc -l)
[ "$OLD" -lt "$ALL" ] || die "don ban cu se xoa het $ALL tep (kiem dong ho may chu); khong xoa gi, ban sao luu moi van con"
find "$BACKUP_DIR" -maxdepth 1 -name 'clinix-*' -mtime +"$KEEP_DAYS" -delete || die "khong don duoc ban sao luu cu"

# Số cặp còn giữ = số tệp CSDL có tệp chat cùng STAMP
PAIRS=0
for f in "$BACKUP_DIR"/clinix-db-*.sql.gz; do
  [ -e "$f" ] || continue
  s=${f##*/clinix-db-}
  s=${s%.sql.gz}
  if [ -e "$BACKUP_DIR/clinix-chat-$s.tar.gz" ]; then PAIRS=$((PAIRS + 1)); fi
done

DONE=1
echo "OK $STAMP db=$DB_KB chat=$CHAT_KB giu=$PAIRS"
