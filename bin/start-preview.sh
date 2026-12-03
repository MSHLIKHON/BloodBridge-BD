#!/bin/sh
set -eu
project_dir=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
php_bin=${BLOODBRIDGE_PHP:-/Applications/XAMPP/xamppfiles/bin/php}
if [ ! -x "$php_bin" ]; then php_bin=php; fi
cd "$project_dir"
echo 'BloodBridge preview: http://127.0.0.1:8511/design/v2/index.html?live=1'
echo 'Database credentials are read from environment or config/database.local.php.'
exec "$php_bin" -d session.save_path=/tmp -S 127.0.0.1:8511 -t "$project_dir"
