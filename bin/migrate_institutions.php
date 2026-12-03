<?php
declare(strict_types=1);
if(PHP_SAPI!=='cli')exit('CLI only');
require_once __DIR__.'/../includes/auth.php';
require_once __DIR__.'/../includes/institutions.php';
migrate_institutions(db());
echo "Institution and opt-in directory tables ready. Existing accounts unchanged.\n";
