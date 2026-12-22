CREATE TABLE `studio_consultations` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`desk_customer_id` integer NOT NULL,
	`external_id` text NOT NULL,
	`ref` text DEFAULT '' NOT NULL,
	`dept` text DEFAULT '' NOT NULL,
	`visit` integer DEFAULT 1 NOT NULL,
	`consultant` text DEFAULT '' NOT NULL,
	`event_date` text DEFAULT '' NOT NULL,
	`deadline` text DEFAULT '' NOT NULL,
	`event_role` text DEFAULT '[]' NOT NULL,
	`silhouette` text DEFAULT '[]' NOT NULL,
	`palette` text DEFAULT '[]' NOT NULL,
	`craft` text DEFAULT '[]' NOT NULL,
	`notes` text DEFAULT '' NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`desk_customer_id`) REFERENCES `desk_customers`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `studio_consultations_external` ON `studio_consultations` (`external_id`);--> statement-breakpoint
CREATE TABLE `studio_photos` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`consultation_id` integer NOT NULL,
	`file_key` text NOT NULL,
	`thumb_key` text NOT NULL,
	`bytes` integer NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`consultation_id`) REFERENCES `studio_consultations`(`id`) ON UPDATE no action ON DELETE no action
);
