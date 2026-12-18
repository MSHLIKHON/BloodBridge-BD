<?php
declare(strict_types=1);
function render_auth_header():void { require __DIR__.'/qa_notice.php'; ?>
<header class="auth-site-header">
    <a class="auth-site-brand" href="design/v2/index.html?live=1" aria-label="BloodBridge BD home"><span aria-hidden="true">+</span>BloodBridge BD</a>
    <nav aria-label="Account navigation"><a href="design/v2/index.html?live=1">Home</a><a class="auth-signin-link" href="design/v2/index.html?live=1&amp;workspace=1">Sign in</a></nav>
</header>
<?php }
function render_auth_footer():void { ?>
<footer class="auth-site-footer"><strong>BloodBridge BD</strong><span>Find blood. Give blood. Stay connected.</span></footer>
<?php }
