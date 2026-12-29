function shouldStartHidden(profile) {
  return Boolean(profile && profile.version === 1 && profile.startHidden === true);
}

module.exports = { shouldStartHidden };
