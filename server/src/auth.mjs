export function sanitizeUser(user) {
  if (!user) return null;
  const { passwordHash, ...safe } = user;
  return safe;
}

export function createAuthMiddleware(getDefaultUser) {
  function resolveUser() {
    const user = getDefaultUser();
    if (user) return user;
    return {
      uid: 'usr_admin_01',
      displayName: 'Subi Local Workspace',
      email: 'admin@subionline.local',
      phone: '',
      address: '',
      role: 'admin',
      notificationPrefs: { emailUpdates: true, statusAlerts: true },
    };
  }

  const passThrough = (req, _res, next) => {
    req.user = resolveUser();
    next();
  };

  return {
    optionalAuth: passThrough,
    requireAuth: passThrough,
    requireStaffOrAdmin: passThrough,
    requireAdmin: passThrough,
  };
}
