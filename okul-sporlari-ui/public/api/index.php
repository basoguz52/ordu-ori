<?php
// cPanel'de okul alt alanı ile backend aynı üst dizindedir.
if (!str_starts_with($_SERVER['REQUEST_URI'] ?? '', '/api/school/')) {
    http_response_code(404);
    exit;
}
require dirname(__DIR__, 2) . '/backend/public/index.php';
