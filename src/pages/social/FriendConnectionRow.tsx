import type { ReactNode } from "react";
import type { FriendConnection } from "../../lib/friends";
import { getProfileAvatarOption } from "../../app/profile";
import { getFriendConnectionDisplayName, getFriendConnectionMeta } from "../../app/social";

export interface FriendConnectionRowProps {
  connection: FriendConnection;
  children: ReactNode;
  onOpenProfile?: (publicId: string) => void;
}

export function FriendConnectionRow({
  connection,
  children,
  onOpenProfile,
}: FriendConnectionRowProps) {
  const avatarOption = getProfileAvatarOption(connection.avatarId);
  const canOpenProfile = Boolean(connection.publicId && onOpenProfile);
  const handleOpenProfile = () => {
    if (!connection.publicId || !onOpenProfile) {
      return;
    }

    onOpenProfile(connection.publicId);
  };

  return (
    <article className="friend-row">
      <button
        className="friend-profile-link"
        type="button"
        onClick={handleOpenProfile}
        disabled={!canOpenProfile}
      >
        <img src={avatarOption.source} alt="" aria-hidden="true" loading="lazy" />
        <span>
          <strong>{getFriendConnectionDisplayName(connection)}</strong>
          <em>{connection.publicId ? `@${connection.publicId}` : "ID未設定"}</em>
          <small>{getFriendConnectionMeta(connection)}</small>
        </span>
      </button>
      <div className="friend-row-actions">{children}</div>
    </article>
  );
}
