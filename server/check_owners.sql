SELECT u.user_id, u.full_name, u.email, u.is_active, r.role_name
FROM app_users u
JOIN user_roles ur ON ur.user_id = u.user_id
JOIN roles r ON r.role_id = ur.role_id
WHERE r.role_name = 'owner'
ORDER BY u.user_id;
