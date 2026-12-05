SELECT role_id, role_name
FROM roles
ORDER BY role_id;

SELECT permission_id, permission_key
FROM permissions
WHERE permission_key LIKE 'retainers.%'
ORDER BY permission_key;
