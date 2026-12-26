ALTER TABLE "cie_outbox" ADD COLUMN "claim_token" uuid;--> statement-breakpoint
ALTER TABLE "cie_outbox" ADD COLUMN "locked_until" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "cie_outbox" ADD COLUMN "last_error" varchar(512);--> statement-breakpoint
ALTER TABLE "cie_outbox" DROP CONSTRAINT "cie_outbox_status_check";--> statement-breakpoint
ALTER TABLE "cie_outbox" ADD CONSTRAINT "cie_outbox_status_check" CHECK ("cie_outbox"."status" IN ('PENDING', 'PROCESSING', 'DELIVERED', 'DEAD'));--> statement-breakpoint
ALTER TABLE "cie_outbox" ADD CONSTRAINT "cie_outbox_claim_lease_check" CHECK (("cie_outbox"."status" = 'PROCESSING' AND "cie_outbox"."claim_token" IS NOT NULL AND "cie_outbox"."locked_until" IS NOT NULL) OR ("cie_outbox"."status" <> 'PROCESSING' AND "cie_outbox"."claim_token" IS NULL AND "cie_outbox"."locked_until" IS NULL));--> statement-breakpoint
ALTER TABLE "cie_outbox" ADD CONSTRAINT "cie_outbox_delivered_at_check" CHECK (("cie_outbox"."status" = 'DELIVERED' AND "cie_outbox"."delivered_at" IS NOT NULL) OR ("cie_outbox"."status" <> 'DELIVERED' AND "cie_outbox"."delivered_at" IS NULL));--> statement-breakpoint
ALTER TABLE "cie_outbox" ADD CONSTRAINT "cie_outbox_last_error_bounded_check" CHECK ("cie_outbox"."last_error" IS NULL OR length("cie_outbox"."last_error") <= 512);
