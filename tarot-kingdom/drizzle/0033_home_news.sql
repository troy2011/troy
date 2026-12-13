CREATE TABLE `home_news` (
  `id` integer PRIMARY KEY NOT NULL CHECK (`id` = 1),
  `mode` text NOT NULL CHECK (`mode` IN ('automatic','custom','off')),
  `ja` text NOT NULL,
  `en` text NOT NULL
);
