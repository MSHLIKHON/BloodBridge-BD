<!-- File purpose: Footer provides shared application logic and presentation helpers. -->
    </main>
    <?php require __DIR__.'/brand_footer.php'; ?>
    <script src="assets/js/app.js?v=70"></script>
    <script src="assets/js/address.js?v=110"></script>
    <?php if(!empty($workspaceDesign)): ?><script src="assets/js/workspace-ui.js?v=1"></script><?php endif; ?>
    <?php if(!empty($enableMap)): ?><script src="assets/vendor/leaflet/leaflet.js"></script><script src="assets/js/maps.js?v=111"></script><?php endif; ?>
</body>
</html>
