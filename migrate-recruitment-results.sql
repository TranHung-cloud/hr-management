-- PostgreSQL. Chay thu cong; khong thay doi CDM/schema va khong xoa lich su.
-- Nen sao luu du lieu va tam dung thao tac tuyen dung khi chay.
-- Ten vong cu duoc ho tro: "Đã tuyển dụng", "Đã tuyển", "Từ chối".
-- Neu nhom da doi ten cac vong nay, doi cac ten trong script truoc khi chay.
BEGIN;
SET LOCAL lock_timeout = '5s';
LOCK TABLE application, interview_process, interview_stage IN SHARE ROW EXCLUSIVE MODE;

-- Chi suy ra ket qua khi ho so con SUBMITTED va VONG CUOI theo thu tu la vong ket qua.
-- Ket qua da chot tu truoc duoc giu nguyen.
CREATE TEMP TABLE recruitment_result_migration ON COMMIT DROP AS
WITH latest AS (
    SELECT DISTINCT ON (ip.app_id)
           ip.app_id, s.is_name
    FROM interview_process ip
    JOIN interview_stage s ON s.is_id = ip.is_id
    ORDER BY ip.app_id, s.is_order DESC, s.is_id DESC
)
SELECT a.app_id,
       a.app_status AS old_status,
       CASE WHEN lower(btrim(latest.is_name)) = 'từ chối'
            THEN 'REJECTED' ELSE 'ACCEPTED' END AS new_status,
       latest.is_name AS old_stage
FROM application a
JOIN latest ON latest.app_id = a.app_id
WHERE a.app_status = 'SUBMITTED'
  AND lower(btrim(latest.is_name)) IN ('đã tuyển dụng', 'đã tuyển', 'từ chối');

-- Xem danh sach ho so se duoc cap nhat trong ket qua truy van nay.
SELECT * FROM recruitment_result_migration ORDER BY app_id;

UPDATE application a
SET app_status = m.new_status
FROM recruitment_result_migration m
WHERE a.app_id = m.app_id;

-- Giu nguyen is_id, is_order va toan bo interview_process/nhan xet.
-- Tien to danh dau vong chi doc lich su, khong con chon de chuyen vong.
UPDATE interview_stage
SET is_name = '[Kết quả cũ] ' || btrim(is_name)
WHERE lower(btrim(is_name)) IN ('đã tuyển dụng', 'đã tuyển', 'từ chối');

SELECT app_status, count(*) FROM application GROUP BY app_status ORDER BY app_status;
COMMIT;

-- Chay lai an toan: cac vong da danh dau khong duoc suy ra ket qua lan nua,
-- nen ho so da duoc HR mo lai sau lan chay dau se khong bi dong lai.
-- Khong chay tu dong qua Spring Boot va khong gui email tu script nay.
