<?php
declare(strict_types=1);
function render_auth_header():void { require __DIR__.'/qa_notice.php'; ?>
<header class="auth-site-header">
    <a class="auth-site-brand" href="design/v2/index.html?live=1" aria-label="BloodBridge BD home"><img class="bb-symbol" src="assets/icons/app-192.png" width="40" height="40" alt=""><strong>Blood<span class="bb-accent">Bridge</span> BD</strong></a>
    <nav aria-label="Account navigation"><a href="design/v2/index.html?live=1">Home</a><a class="auth-signin-link" href="design/v2/index.html?live=1&amp;workspace=1">Sign in</a></nav>
</header>
<?php }
function render_auth_footer():void { ?>
<?php require __DIR__.'/brand_footer.php'; ?>
<?php }
