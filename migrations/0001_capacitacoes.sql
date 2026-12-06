CREATE TABLE `sessions` (
	`owner` text NOT NULL,
	`id` text NOT NULL,
	`themeId` text NOT NULL,
	`status` text NOT NULL,
	`date` text NOT NULL,
	`expected` text NOT NULL,
	`subject` text NOT NULL,
	`content` text NOT NULL,
	`instructor` text NOT NULL,
	`audience` text NOT NULL,
	`participants` integer,
	`hours` text NOT NULL,
	`certificate` text NOT NULL,
	PRIMARY KEY(`owner`, `id`)
);

CREATE INDEX `sessions_theme` ON `sessions` (`owner`,`themeId`);
CREATE TABLE `themes` (
	`owner` text NOT NULL,
	`id` text NOT NULL,
	`name` text NOT NULL,
	`audience` text NOT NULL,
	`program` text NOT NULL,
	`frequency` integer,
	`source` text NOT NULL,
	PRIMARY KEY(`owner`, `id`)
);
