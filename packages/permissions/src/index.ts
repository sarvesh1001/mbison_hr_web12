export function hasPerm(permissions: string[] | undefined, perm: string): boolean {
    if (!permissions || permissions.length === 0) return false;
    return permissions.includes(perm);
  }
  
  export function hasAnyPerm(permissions: string[] | undefined, perms: string[]): boolean {
    if (!permissions || permissions.length === 0) return false;
    return perms.some((p) => permissions.includes(p));
  }
  
  export function hasAllPerms(permissions: string[] | undefined, perms: string[]): boolean {
    if (!permissions || permissions.length === 0) return false;
    return perms.every((p) => permissions.includes(p));
  }