#!/usr/bin/env bash
# Thử khôi phục một cặp tệp sao lưu (do backup.sh tạo) vào một MySQL TẠM, KHÔNG đụng staging.
# Chạy trên máy bất kỳ có Docker (dự kiến máy của Đại) bằng `bash`. Hướng dẫn đầy đủ: docs/DEPLOY_STAGING.md mục 6.
#
#   bash restore-test.sh clinix-db-<STAMP>.sql.gz clinix-chat-<STAMP>.tar.gz [doi-chieu.tsv]
#
# Làm gì:
#   1. Khởi một MySQL 8.4 tạm (tên clinixbk-restore-<STAMP>, mật khẩu ngẫu nhiên sinh ngay đây, không công bố cổng,
#      dữ liệu nằm trong tmpfs nên biến mất cùng container), đợi sẵn sàng, nạp tệp CSDL.
#   2. In số bảng, số dòng bảng migrations và số dòng (COUNT(*)) của TỪNG bảng; bảng trọng tâm in riêng.
#   3. Giải nén tệp chat vào thư mục tạm, in số tệp và tổng dung lượng, kiểm mọi khoá tin_nhan.tep_dinh_kem có tệp tương ứng.
#   4. Luôn dọn container và thư mục tạm (cả khi lỗi). Dòng cuối cùng: KHOI PHUC OK hoặc KHOI PHUC LOI (thoát 0 hoặc 1).
#
# Tệp đối chiếu (tùy chọn): mỗi dòng `ten_bang<TAB>so_dong`, thêm tùy chọn dòng `@chat_thieu<TAB>N` (số khoá chat không có tệp NGAY TRÊN STAGING).
# Cách tạo nó trên máy chủ: docs/DEPLOY_STAGING.md. Có tệp này thì script so với kết quả khôi phục; không có thì chỉ in.
#
# Biến môi trường (tùy chọn): MYSQL_IMAGE=mysql:8.4, WAIT_SECONDS=180 (hạn chót đợi MySQL sẵn sàng).
#
# Bản sao lưu chứa dữ liệu cá nhân của người dùng thử: sao chép ra máy này để thử xong thì XÓA, không đưa lên Drive chung hay Git.
set -euo pipefail
umask 077
# Git Bash trên Windows tự đổi đối số bắt đầu bằng "/" (vd. /var/lib/mysql) thành đường dẫn Windows; trên Linux biến này vô hại
export MSYS_NO_PATHCONV=1

usage() {
  echo "Cach dung: bash restore-test.sh <clinix-db-STAMP.sql.gz> <clinix-chat-STAMP.tar.gz> [doi-chieu.tsv]" >&2
  exit 2
}
if [ "${1:-}" = "-h" ] || [ "${1:-}" = "--help" ]; then usage; fi
[ $# -ge 2 ] && [ $# -le 3 ] || usage
DB_FILE=$1
CHAT_FILE=$2
REF_FILE=${3:-}
MYSQL_IMAGE="${MYSQL_IMAGE:-mysql:8.4}"
WAIT_SECONDS="${WAIT_SECONDS:-180}"

# Dấu thời gian lấy từ tên tệp CSDL (clinix-db-<STAMP>.sql.gz); tên khác dạng thì dùng giờ hiện tại
stamp_of() {
  local name=${1##*/}
  name=${name#clinix-*-}
  name=${name%%.*}
  if [[ $name =~ ^[0-9]{8}-[0-9]{6}$ ]]; then echo "$name"; fi
}
STAMP_DB=$(stamp_of "$DB_FILE")
STAMP_CHAT=$(stamp_of "$CHAT_FILE")
STAMP=${STAMP_DB:-$(date +%Y%m%d-%H%M%S)}

NAME="clinixbk-restore-$STAMP"
WORK=""
DONE=0
REASON=""
PROBLEMS=""
STARTED=0

# Mọi lối thoát đi qua đây: dọn container và thư mục tạm, rồi in dòng kết quả cuối cùng.
on_exit() {
  local code=$?
  if [ "$STARTED" -eq 1 ]; then
    docker rm -f "$NAME" >/dev/null 2>&1 || true
    echo "Da don container $NAME (tmpfs nen khong con du lieu)."
  fi
  if [ -n "$WORK" ]; then
    rm -rf "$WORK"
    echo "Da xoa thu muc tam."
  fi
  if [ "$DONE" -eq 1 ]; then
    echo "KHOI PHUC OK"
  else
    echo "Ly do: ${REASON:-loi khong xac dinh (ma thoat $code)}"
    echo "KHOI PHUC LOI"
  fi
}
trap on_exit EXIT
trap 'REASON="bi ngat boi tin hieu"; exit 1' INT TERM HUP

die() {
  REASON="$*"
  exit 1
}
# Ghi nhận một vấn đề nhưng vẫn in nốt các phần còn lại; cuối script mới kết luận
problem() { PROBLEMS="${PROBLEMS}${PROBLEMS:+; }$*"; }

# Chạy mysql trong container tạm. Mật khẩu lấy từ môi trường CỦA CONTAINER (không qua dòng lệnh); đối số thêm (-N -B ...) đi qua "$@".
sql() {
  docker exec -i "$NAME" sh -c 'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" mysql -uroot --default-character-set=utf8mb4 "$@"' sh "$@"
}

# --- 0. Kiểm đầu vào ---
[ -f "$DB_FILE" ] || die "khong thay tep CSDL: $DB_FILE"
[ -f "$CHAT_FILE" ] || die "khong thay tep chat: $CHAT_FILE"
[ -z "$REF_FILE" ] || [ -f "$REF_FILE" ] || die "khong thay tep doi chieu: $REF_FILE"
if [ -n "$STAMP_DB" ] && [ -n "$STAMP_CHAT" ] && [ "$STAMP_DB" != "$STAMP_CHAT" ]; then
  die "hai tep khac dau thoi gian ($STAMP_DB va $STAMP_CHAT): CSDL va tep chat phai cung mot lan sao luu"
fi
gzip -t "$DB_FILE" || die "tep CSDL khong phai gzip hop le"
gzip -t "$CHAT_FILE" || die "tep chat khong phai gzip hop le"
docker info >/dev/null 2>&1 || die "khong goi duoc Docker (Docker Desktop da bat chua)"
WORK=$(mktemp -d)

# --- 1. MySQL tạm ---
echo "== Khoi MySQL tam: $NAME ($MYSQL_IMAGE) =="
# Mật khẩu ngẫu nhiên chỉ sống trong tiến trình này; `-e TEN` (không có giá trị) lấy từ môi trường nên không nằm trên dòng lệnh
MYSQL_ROOT_PASSWORD=$(od -An -N16 -tx1 /dev/urandom | tr -d ' \n')
export MYSQL_ROOT_PASSWORD
STARTED=1
# Không có -p: cổng không công bố ra máy chủ. tmpfs: dữ liệu mất khi container dừng. performance_schema tắt để đỡ tốn RAM (không ảnh hưởng việc nạp)
docker run -d --rm --name "$NAME" --tmpfs /var/lib/mysql -e MYSQL_ROOT_PASSWORD "$MYSQL_IMAGE" --performance-schema=OFF >/dev/null ||
  die "khong khoi duoc container tam (da co container ten $NAME chua?)"
unset MYSQL_ROOT_PASSWORD

# Khi khởi tạo lần đầu, MySQL chạy một máy chủ tạm chỉ nghe socket rồi khởi động lại; ping qua TCP chỉ thành công khi máy chủ thật đã lên
READY=0
for ((waited = 0; waited < WAIT_SECONDS; waited += 2)); do
  if docker exec "$NAME" sh -c 'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" mysqladmin -uroot -h127.0.0.1 --protocol=tcp ping --silent' >/dev/null 2>&1; then
    READY=1
    break
  fi
  if [ "$(docker inspect -f '{{.State.Running}}' "$NAME" 2>/dev/null || echo false)" != "true" ]; then
    die "container MySQL tam da dung truoc khi san sang"
  fi
  sleep 2
done
if [ "$READY" -ne 1 ]; then
  docker logs --tail 5 "$NAME" >&2 2>&1 || true
  die "MySQL tam chua san sang sau ${WAIT_SECONDS} giay"
fi
echo "MySQL tam san sang sau khoang ${waited} giay."

# --- 2. Nạp CSDL ---
echo "== Nap tep CSDL ($(wc -c <"$DB_FILE") byte nen) =="
gzip -dc "$DB_FILE" | sql || die "khong nap duoc tep CSDL (loi MySQL o tren)"

DB_LIST=$(printf "SELECT schema_name FROM information_schema.schemata WHERE schema_name NOT IN ('mysql','information_schema','performance_schema','sys') ORDER BY 1;\n" | sql -N -B) ||
  die "khong liet ke duoc co so du lieu da nap"
[ -n "$DB_LIST" ] || die "tep CSDL khong tao co so du lieu nao"
[ "$(printf '%s\n' "$DB_LIST" | wc -l)" -eq 1 ] || die "tep CSDL tao nhieu hon mot co so du lieu: $(printf '%s' "$DB_LIST" | tr '\n' ' ')"
DB=$DB_LIST

TABLES=$(printf "SELECT table_name FROM information_schema.tables WHERE table_schema = '%s' AND table_type = 'BASE TABLE' ORDER BY table_name;\n" "$DB" | sql -N -B) ||
  die "khong liet ke duoc bang"
[ -n "$TABLES" ] || die "co so du lieu '$DB' khong co bang nao sau khi nap"

# COUNT(*) từng bảng (TABLE_ROWS của InnoDB chỉ là số ước lượng). Một câu UNION ALL, kết quả `ten_bang<TAB>so_dong`, sắp theo mã byte
UNION_SQL=""
for t in $TABLES; do
  UNION_SQL+="${UNION_SQL:+ UNION ALL }SELECT '$t', COUNT(*) FROM \`$DB\`.\`$t\`"
done
TAB=$(printf '\t')
printf '%s;\n' "$UNION_SQL" | sql -N -B | LC_ALL=C sort -t "$TAB" -k1,1 >"$WORK/dem.tsv" || die "khong dem duoc so dong cac bang"
TABLE_COUNT=$(wc -l <"$WORK/dem.tsv")
[ "$TABLE_COUNT" -ge 1 ] || die "khong dem duoc bang nao"

row_of() { awk -F'\t' -v t="$1" '$1 == t { print $2; found = 1 } END { if (!found) print "(khong co bang)" }' "$WORK/dem.tsv"; }

echo
echo "== Tong quan =="
echo "co so du lieu     : $DB"
echo "so bang           : $TABLE_COUNT"
echo "dong bang migrations: $(row_of migrations)"
echo
echo "== Bang trong tam =="
for t in tai_khoan lich_hen giao_dich_thanh_toan vi_noi_bo giao_dich_vi hoi_thoai tin_nhan; do
  printf '  %-28s %s\n' "$t" "$(row_of "$t")"
done
echo
echo "== So dong tung bang =="
awk -F'\t' '{ printf "  %-40s %s\n", $1, $2 }' "$WORK/dem.tsv"

# --- 3. Tệp chat ---
echo
echo "== Tep chat =="
mkdir "$WORK/chat"
gzip -dc "$CHAT_FILE" | tar -xf - -C "$WORK/chat" || die "khong giai nen duoc tep chat"
(cd "$WORK/chat" && find . -type f | sed 's|^\./||' | LC_ALL=C sort) >"$WORK/tep.txt"
FILE_COUNT=$(wc -l <"$WORK/tep.txt")
FILE_BYTES=$(find "$WORK/chat" -type f -printf '%s\n' | awk '{ s += $1 } END { print s + 0 }')
echo "so tep da giai nen: $FILE_COUNT ($FILE_BYTES byte)"

HAS_COLUMN=$(printf "SELECT COUNT(*) FROM information_schema.columns WHERE table_schema = '%s' AND table_name = 'tin_nhan' AND column_name = 'tep_dinh_kem';\n" "$DB" | sql -N -B) ||
  die "khong kiem duoc cot tin_nhan.tep_dinh_kem"
MISSING_N=""
if [ "$HAS_COLUMN" != "1" ]; then
  echo "CHUA KIEM khoa tep: khong co cot tin_nhan.tep_dinh_kem trong CSDL da nap"
else
  printf "SELECT DISTINCT tep_dinh_kem FROM \`%s\`.tin_nhan WHERE tep_dinh_kem IS NOT NULL;\n" "$DB" | sql -N -B | LC_ALL=C sort >"$WORK/khoa.txt" ||
    die "khong doc duoc khoa tep trong tin_nhan"
  LC_ALL=C comm -23 "$WORK/khoa.txt" "$WORK/tep.txt" >"$WORK/thieu.txt"
  MISSING_N=$(wc -l <"$WORK/thieu.txt")
  echo "so khoa tep tin nhan tro toi : $(wc -l <"$WORK/khoa.txt")"
  echo "so khoa KHONG co tep         : $MISSING_N"
  if [ "$MISSING_N" -gt 0 ]; then
    # Chỉ in khoá đúng dạng yyyy/mm/<uuid>.<đuôi> (tối đa 5), không in gì khác
    awk -v n=5 'c < n && /^[0-9]{4}\/(0[1-9]|1[0-2])\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.[a-z]{3,4}$/ { print "  vi du: " $0; c++ }' "$WORK/thieu.txt"
    BAD_FORM=$(awk '!/^[0-9]{4}\/(0[1-9]|1[0-2])\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.[a-z]{3,4}$/' "$WORK/thieu.txt" | wc -l)
    [ "$BAD_FORM" -eq 0 ] || echo "  ($BAD_FORM khoa khong dung dang yyyy/mm/<uuid>.<duoi>, khong in)"
  fi
  echo "so tep khong co tin nhan nao tro toi: $(LC_ALL=C comm -13 "$WORK/khoa.txt" "$WORK/tep.txt" | wc -l) (tep mo coi, tep tam; khong phai loi)"
fi

# --- 4. Đối chiếu (nếu có) ---
if [ -n "$REF_FILE" ]; then
  echo
  echo "== Doi chieu voi $REF_FILE =="
  # Bỏ \r (tệp tạo ở Windows), bỏ dòng đặc biệt bắt đầu bằng @, sắp theo tên bảng để `join` ghép được với dem.tsv
  tr -d '\r' <"$REF_FILE" | awk -F'\t' 'NF == 2 && substr($1, 1, 1) != "@"' | LC_ALL=C sort -t "$TAB" -k1,1 >"$WORK/ref.tsv"
  [ -s "$WORK/ref.tsv" ] || die "tep doi chieu khong co dong nao dang ten_bang<TAB>so_dong"
  # Bảng chỉ có ở một bên thì bên kia hiện "(thieu)" và cũng tính là khác
  LC_ALL=C join -t "$TAB" -a1 -a2 -e '(thieu)' -o 0,1.2,2.2 "$WORK/ref.tsv" "$WORK/dem.tsv" |
    awk -F'\t' '$2 != $3 { printf "  KHAC %-34s doi chieu=%s khoi phuc=%s\n", $1, $2, $3 }' >"$WORK/diff.txt"
  DIFF_N=$(wc -l <"$WORK/diff.txt")
  cat "$WORK/diff.txt"
  if [ "$DIFF_N" -eq 0 ]; then
    echo "so dong khop doi chieu: $(wc -l <"$WORK/ref.tsv") bang"
  else
    problem "$DIFF_N bang lech so dong so voi tep doi chieu"
  fi
  REF_MISSING=$(tr -d '\r' <"$REF_FILE" | awk -F'\t' '$1 == "@chat_thieu" { print $2 }' | tail -n 1)
  if [ -n "$REF_MISSING" ] && [ -n "$MISSING_N" ]; then
    if [ "$REF_MISSING" = "$MISSING_N" ]; then
      echo "so khoa chat thieu tep khop staging: $MISSING_N"
    else
      problem "so khoa chat thieu tep: khoi phuc=$MISSING_N, staging=$REF_MISSING"
    fi
  fi
else
  REF_MISSING=""
fi

# --- 5. Kết luận ---
if [ -n "$MISSING_N" ] && [ "$MISSING_N" -gt 0 ] && [ -z "$REF_MISSING" ]; then
  problem "$MISSING_N khoa chat khong co tep (neu staging cung thieu tu truoc thi truyen tep doi chieu co dong @chat_thieu de so; xem tai lieu)"
fi
echo
[ -z "$PROBLEMS" ] || die "$PROBLEMS"
DONE=1
