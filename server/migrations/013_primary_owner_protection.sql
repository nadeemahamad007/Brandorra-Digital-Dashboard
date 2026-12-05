BEGIN;

-- Protect the permanent Primary Owner account (user_id = 2).
CREATE OR REPLACE FUNCTION public.protect_primary_owner_account()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF OLD.user_id = 2
     OR LOWER(TRIM(OLD.email)) = 'digitalbrandorra@gmail.com' THEN

    IF TG_OP = 'DELETE' THEN
      RAISE EXCEPTION 'Permanent Primary Owner account cannot be deleted.';
    END IF;

    IF NEW.user_id IS DISTINCT FROM OLD.user_id
       OR LOWER(TRIM(NEW.email)) IS DISTINCT FROM 'digitalbrandorra@gmail.com'
       OR (OLD.is_active IS TRUE AND NEW.is_active IS NOT TRUE) THEN
      RAISE EXCEPTION 'Permanent Primary Owner identity and active status are protected.';
    END IF;
  END IF;

  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_protect_primary_owner_account ON public.app_users;

CREATE TRIGGER trg_protect_primary_owner_account
BEFORE UPDATE OR DELETE ON public.app_users
FOR EACH ROW
EXECUTE FUNCTION public.protect_primary_owner_account();


-- Protect the Primary Owner's Owner-role assignment.
CREATE OR REPLACE FUNCTION public.protect_primary_owner_role()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
  existing_role_name TEXT;
BEGIN
  IF OLD.user_id = 2 THEN
    SELECT role_name INTO existing_role_name
    FROM public.roles
    WHERE role_id = OLD.role_id;

    IF existing_role_name = 'owner' THEN
      IF TG_OP = 'DELETE' THEN
        RAISE EXCEPTION 'Primary Owner role cannot be removed.';
      END IF;

      IF NEW.user_id IS DISTINCT FROM OLD.user_id
         OR NEW.role_id IS DISTINCT FROM OLD.role_id THEN
        RAISE EXCEPTION 'Primary Owner role assignment cannot be changed.';
      END IF;
    END IF;
  END IF;

  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_protect_primary_owner_role ON public.user_roles;

CREATE TRIGGER trg_protect_primary_owner_role
BEFORE UPDATE OR DELETE ON public.user_roles
FOR EACH ROW
EXECUTE FUNCTION public.protect_primary_owner_role();

COMMIT;

