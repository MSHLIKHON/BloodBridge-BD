<?php
declare(strict_types=1);
if(PHP_SAPI!=='cli')exit('CLI only');
require_once __DIR__.'/../includes/auth.php';require_once __DIR__.'/../includes/chat.php';
migrate_chat(db());echo "Chat tables ready. Existing accounts and requests unchanged.\n";
