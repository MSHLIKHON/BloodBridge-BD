<?php
/** Everyone enters through the same public homepage; private workspaces require sign-in. */
declare(strict_types=1);
header('Location: design/v2/index.html?live=1',true,302);
exit;
