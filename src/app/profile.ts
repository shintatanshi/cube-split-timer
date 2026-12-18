import type { AuthIdentity, AuthUser } from "../lib/auth";
import type { ProfileRow } from "../lib/admin";
import { DEFAULT_PROFILE_AVATAR_ID, PROFILE_AVATAR_OPTIONS, PROFILE_PUBLIC_ID_LOCK_MS, type ProfileAvatarId } from "./constants";

export function getAuthUserLabel(user: AuthUser): string {
  return getAuthUserDisplayName(user) || user.email || "ログイン中";
}

export function getAuthUserDisplayName(user: AuthUser): string {
  const displayName = user.user_metadata?.display_name;

  if (typeof displayName === "string" && displayName.trim()) {
    return displayName.trim();
  }

  return "";
}

export function normalizeProfilePublicId(value: string): string {
  return value.trim().toLowerCase();
}

export function getAuthUserPublicId(user: AuthUser | null): string {
  const publicId = user?.user_metadata?.public_id;

  return typeof publicId === "string" ? normalizeProfilePublicId(publicId) : "";
}

export function getProfilePublicIdUnlockDate(profile: ProfileRow | null): Date | null {
  if (!profile?.public_id_changed_at) {
    return null;
  }

  const changedAt = new Date(profile.public_id_changed_at);

  if (Number.isNaN(changedAt.getTime())) {
    return null;
  }

  return new Date(changedAt.getTime() + PROFILE_PUBLIC_ID_LOCK_MS);
}

export function formatProfilePublicIdUnlockDate(date: Date): string {
  return new Intl.DateTimeFormat("ja-JP", {
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export function isProfileAvatarId(value: unknown): value is ProfileAvatarId {
  return (
    typeof value === "string" &&
    PROFILE_AVATAR_OPTIONS.some((option) => option.id === value)
  );
}

export function getProfileAvatarOption(avatarId: unknown): (typeof PROFILE_AVATAR_OPTIONS)[number] {
  const safeAvatarId = isProfileAvatarId(avatarId) ? avatarId : DEFAULT_PROFILE_AVATAR_ID;

  return (
    PROFILE_AVATAR_OPTIONS.find((option) => option.id === safeAvatarId) ??
    PROFILE_AVATAR_OPTIONS[0]
  );
}

export function getAuthUserAvatarId(user: AuthUser | null): ProfileAvatarId {
  return getProfileAvatarOption(user?.user_metadata?.avatar_id).id;
}

export function getAuthUserAvatarSource(user: AuthUser | null): string {
  return getProfileAvatarOption(user?.user_metadata?.avatar_id).source;
}

export function getAuthIdentityLabel(identity: AuthIdentity): string {
  if (identity.provider === "email") {
    return "メール";
  }

  if (identity.provider === "google") {
    return "Google";
  }

  return identity.provider;
}
