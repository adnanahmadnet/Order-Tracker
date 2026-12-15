ALTER TABLE `order_items` ADD `arrived_at` integer;--> statement-breakpoint
ALTER TABLE `order_items` ADD `customer_told_at` integer;--> statement-breakpoint
ALTER TABLE `orders` ADD `customer_phone` text;