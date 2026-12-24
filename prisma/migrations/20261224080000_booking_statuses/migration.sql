-- AlterEnum
CREATE TYPE "BookingStatus_new" AS ENUM ('PENDING_PAYMENT', 'PAID', 'PENDING_APPROVAL', 'APPROVED', 'COMPLETED', 'CANCELLED', 'PAYMENT_FAILED');
ALTER TABLE "bookings" ALTER COLUMN "status" DROP DEFAULT;
ALTER TABLE "bookings" ALTER COLUMN "status" TYPE "BookingStatus_new" USING (
  CASE "status"::text
    WHEN 'PENDING' THEN 'PENDING_PAYMENT'
    ELSE "status"::text
  END
)::"BookingStatus_new";
DROP TYPE "BookingStatus";
ALTER TYPE "BookingStatus_new" RENAME TO "BookingStatus";
ALTER TABLE "bookings" ALTER COLUMN "status" SET DEFAULT 'PENDING_PAYMENT';
