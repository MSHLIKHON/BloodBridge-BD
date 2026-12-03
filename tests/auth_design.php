<?php
declare(strict_types=1);
require_once __DIR__.'/../includes/auth.php';
require_once __DIR__.'/../includes/auth_chrome.php';
set_exception_handler(function(Throwable $error):void{fwrite(STDERR,$error->getMessage().PHP_EOL);exit(1);});
function auth_design_check(bool $ok,string $label):void{if(!$ok)throw new RuntimeException('FAIL: '.$label);echo 'PASS: '.$label.PHP_EOL;}
foreach(['register.php','hospital_apply.php','verify_account.php','login.php','hospital_login.php'] as $file){
    $source=file_get_contents(__DIR__.'/../'.$file);
    auth_design_check(str_contains($source,'auth-unified.css'),'Shared account style: '.$file);
    auth_design_check(substr_count($source,'render_auth_header();')===1&&substr_count($source,'render_auth_footer();')===1,'Single shared header/footer: '.$file);
}
// Render the actual OTP view with fictional display values, without creating an account.
$source=file_get_contents(__DIR__.'/../verify_account.php');
$view=substr($source,strpos($source,'<!doctype html>'));
$view=str_replace('__DIR__',var_export(realpath(__DIR__.'/..'),true),$view);
$shownCode='123456';$errors=[];$successMessage=null;$email='design.qa@bloodbridge.test';
ob_start();eval('?>'.$view);$html=ob_get_clean();
auth_design_check(substr_count($html,'class="auth-site-footer"')===1,'OTP renders one footer');
auth_design_check(str_contains($html,'autocomplete="one-time-code"')&&str_contains($html,'inputmode="numeric"'),'OTP retains accessible code input');
auth_design_check(str_contains($html,'Demo OTP')&&str_contains($html,'123456'),'Demo verification remains clearly labeled');
