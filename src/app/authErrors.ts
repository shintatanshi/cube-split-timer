export function getAuthErrorMessage(error: unknown): string {
  if (error instanceof Error && error.message.trim()) {
    return error.message;
  }

  return "認証に失敗しました。入力内容をご確認ください。";
}
