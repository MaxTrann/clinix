#!/usr/bin/env bash
# Chờ CI (ci.yml) của ĐÚNG commit $SHA kết thúc rồi quyết định có cho CD triển khai không.
# Gọi từ job `wait-ci` trong .github/workflows/cd.yml; viết thành file riêng để thử được trên máy bằng bản `gh` giả.
#
# Kết quả (ghi vào $GITHUB_OUTPUT) và mã thoát:
#   CI xanh (success)            -> ok=true,  thoát 0  (deploy-staging được chạy)
#   CI bị hủy (cancelled)        -> ok=false, thoát 0  (KHÔNG phải lỗi: ci.yml đặt cancel-in-progress nên CI của commit cũ bị hủy
#                                                       khi có commit mới hơn; commit mới hơn sẽ được triển khai ở lượt CD của nó)
#   CI đỏ (failure, timed_out…)  -> không ghi ok, thoát 1 (CD đỏ, không triển khai)
#   Không thấy lượt CI / chờ quá lâu / `gh` lỗi liên tiếp -> không ghi ok, thoát 1
#
# Đầu vào (biến môi trường):
#   SHA        commit cần chờ, đủ 40 ký tự (= GITHUB_SHA)         [bắt buộc]
#   REPO       owner/repo (= GITHUB_REPOSITORY)                    [bắt buộc]
#   GH_TOKEN   token cho `gh` (job cấp quyền actions: read); script không in nó ra
# Tham số để thử nghiệm (có mặc định):
#   WAIT_SLEEP=30           giây nghỉ giữa hai lần hỏi
#   WAIT_MAX_TRIES=80       tối đa bao nhiêu lần hỏi (80 x 30 giây = 40 phút; job CI chậm nhất đặt timeout 30 phút)
#   NOT_FOUND_MAX_TRIES=20  số lần hỏi mà chưa thấy lượt CI nào thì bỏ cuộc (20 x 30 giây = 10 phút)
#   GH_ERROR_MAX_TRIES=5    số lần `gh` lỗi LIÊN TIẾP thì bỏ cuộc (mạng chập chờn thì thử lại, token sai thì không chờ 40 phút)
#   GH=gh                   lệnh gh; thử nghiệm đặt đường dẫn tới bản giả
set -euo pipefail

SHA="${SHA:-}"
REPO="${REPO:-}"
GH="${GH:-gh}"
WAIT_SLEEP="${WAIT_SLEEP:-30}"
WAIT_MAX_TRIES="${WAIT_MAX_TRIES:-80}"
NOT_FOUND_MAX_TRIES="${NOT_FOUND_MAX_TRIES:-20}"
GH_ERROR_MAX_TRIES="${GH_ERROR_MAX_TRIES:-5}"
OUTPUT_FILE="${GITHUB_OUTPUT:-/dev/null}"

fail() {
  echo "::error::$*" >&2
  exit 1
}

[[ "$SHA" =~ ^[0-9a-f]{40}$ ]] || fail "SHA phải là 40 ký tự hex (nhận: '${SHA}')."
[[ "$REPO" =~ ^[A-Za-z0-9._-]+/[A-Za-z0-9._-]+$ ]] || fail "REPO phải có dạng owner/repo (nhận: '${REPO}')."
for name in WAIT_SLEEP WAIT_MAX_TRIES NOT_FOUND_MAX_TRIES GH_ERROR_MAX_TRIES; do
  [[ "${!name}" =~ ^[0-9]+$ ]] || fail "${name} phải là số nguyên không âm (nhận: '${!name}')."
done

# Trường `$2` của phần tử đầu tiên trong JSON `$1`; mảng rỗng hoặc trường null cho chuỗi rỗng.
field() {
  jq -r ".[0].${2} // \"\"" <<<"$1"
}

# Hỏi lượt CI MỚI NHẤT của commit (có thể đã chạy lại: gh trả lượt/lần chạy mới nhất). Chỉ lấy lượt do `push` (không lấy lượt của PR).
# Chỉ stdout được lấy làm JSON; stderr của gh đi thẳng ra log để thấy nguyên nhân khi lỗi.
ask_ci() {
  "$GH" run list --repo "$REPO" --workflow ci.yml --commit "$SHA" --event push --limit 1 --json status,conclusion,url
}

not_found=0
gh_errors=0
for ((try = 1; try <= WAIT_MAX_TRIES; try++)); do
  if json=$(ask_ci) && status=$(field "$json" status) && conclusion=$(field "$json" conclusion) && url=$(field "$json" url); then
    gh_errors=0
    if [ -z "$status" ]; then
      not_found=$((not_found + 1))
      echo "Lần ${try}/${WAIT_MAX_TRIES}: chưa thấy lượt CI nào của commit ${SHA:0:12} (${not_found}/${NOT_FOUND_MAX_TRIES})."
      if ((not_found >= NOT_FOUND_MAX_TRIES)); then
        fail "Không thấy lượt CI của commit này (${SHA:0:12}) sau ${not_found} lần hỏi."
      fi
    elif [ "$status" != "completed" ]; then
      echo "Lần ${try}/${WAIT_MAX_TRIES}: CI đang ở trạng thái '${status}': ${url}"
    else
      case "$conclusion" in
        success)
          echo "CI xanh: ${url}"
          echo "ok=true" >>"$OUTPUT_FILE"
          exit 0
          ;;
        cancelled)
          echo "::notice::CI của commit ${SHA:0:12} bị hủy (thường vì có commit mới hơn vào main): bỏ qua triển khai, bản mới hơn sẽ được triển khai. ${url}"
          echo "ok=false" >>"$OUTPUT_FILE"
          exit 0
          ;;
        *)
          fail "CI đỏ — không triển khai (kết quả: '${conclusion}'): ${url}"
          ;;
      esac
    fi
  else
    gh_errors=$((gh_errors + 1))
    echo "Lần ${try}/${WAIT_MAX_TRIES}: không đọc được kết quả từ gh (${gh_errors}/${GH_ERROR_MAX_TRIES} lần liên tiếp)." >&2
    if ((gh_errors >= GH_ERROR_MAX_TRIES)); then
      fail "gh lỗi ${gh_errors} lần liên tiếp: kiểm quyền actions: read của job và trạng thái GitHub."
    fi
  fi
  if ((try < WAIT_MAX_TRIES)); then sleep "$WAIT_SLEEP"; fi
done

fail "Hết giờ chờ: sau ${WAIT_MAX_TRIES} lần hỏi CI của commit ${SHA:0:12} vẫn chưa kết thúc."
