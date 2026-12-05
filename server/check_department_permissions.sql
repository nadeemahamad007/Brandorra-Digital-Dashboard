SELECT
    r.role_name,
    p.permission_key
FROM roles r
JOIN role_permissions rp ON rp.role_id = r.role_id
JOIN permissions p ON p.permission_id = rp.permission_id
WHERE p.permission_key LIKE 'departments.%'
ORDER BY r.role_name, p.permission_key;
