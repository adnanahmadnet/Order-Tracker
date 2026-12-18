CREATE TABLE `shipment_files` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`shipment_id` integer NOT NULL,
	`name` text NOT NULL,
	`kind` text NOT NULL,
	`file_key` text NOT NULL,
	`thumb_key` text,
	`bytes` integer NOT NULL,
	`uploaded_at` integer NOT NULL,
	FOREIGN KEY (`shipment_id`) REFERENCES `shipments`(`id`) ON UPDATE no action ON DELETE no action
);
