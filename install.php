<?php
declare(strict_types=1);
require_once __DIR__.'/config/app.php';
require_once __DIR__.'/includes/auth_chrome.php';
?>
<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Install | BloodBridge BD</title><link rel="stylesheet" href="assets/css/style.css"><link rel="stylesheet" href="assets/css/auth-unified.css"><?php require __DIR__.'/includes/pwa_head.php'; ?><link rel="stylesheet" href="assets/css/depth-ui.css?v=4"></head>
<body class="auth-body auth-unified"><?php render_auth_header(); ?>
<main class="auth-card setup-card verification-card"><div class="auth-brand"><img class="bb-symbol" src="assets/icons/app-192.png" width="32" height="32" alt=""><strong>BloodBridge BD</strong></div><h1>Keep BloodBridge close</h1><p>Add the web app to your home screen. It uses the same account and database as the website.</p>
<button class="button button-primary button-full" data-install-app hidden>Install BloodBridge</button><p data-install-status role="status">If your browser supports installation, an install button will appear here.</p>
<h2>Android or desktop</h2><p>Use the install button above, or your browser’s menu → Install app / Add to Home screen.</p>
<h2>iPhone or iPad</h2><p>Open the website in Safari, then Share → Add to Home Screen. Choose Open as Web App if offered.</p>
<p class="muted">An internet connection is required for login, current blood availability and saved actions. This is an installable website; store-distributed Android/iPhone apps are not included.</p><a class="button button-secondary button-full" href="design/v2/index.html?live=1">Open BloodBridge</a></main>
<?php render_auth_footer(); ?></body></html>
