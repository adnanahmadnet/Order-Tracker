CREATE TABLE `master_numbers` (
	`master_id` integer NOT NULL,
	`order_id` integer NOT NULL,
	`number` integer NOT NULL,
	PRIMARY KEY(`master_id`, `order_id`),
	FOREIGN KEY (`master_id`) REFERENCES `masters`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`order_id`) REFERENCES `orders`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `master_numbers_master_number` ON `master_numbers` (`master_id`,`number`);