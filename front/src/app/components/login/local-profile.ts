interface LocalLogin {
  at: number;
  device: string;
}

const storageKey = (account: string) =>
  `chengli-account:${encodeURIComponent(account)}`;

export interface LocalProfile {
  nickname: string;
  organization: string;
  email: string;
  logins: LocalLogin[];
  passwordChangedAt?: number;
}

export function readLocalProfile(account: string): LocalProfile {
  const defaults = {
    nickname: account.split('@')[0],
    organization: '',
    email: account.includes('@') ? account : '',
    logins: [],
  };
  try {
    return {
      ...defaults,
      ...JSON.parse(localStorage.getItem(storageKey(account)) ?? '{}'),
    };
  } catch {
    return defaults;
  }
}

export function updateLocalProfile(
  account: string,
  changes: Partial<LocalProfile>,
): void {
  localStorage.setItem(
    storageKey(account),
    JSON.stringify({ ...readLocalProfile(account), ...changes }),
  );
}

export function rememberLocalLogin(account: string): void {
  const ua = navigator.userAgent;
  const browser = /Edg\//.test(ua)
    ? 'Edge'
    : /Chrome\//.test(ua)
      ? 'Chrome'
      : /Firefox\//.test(ua)
        ? 'Firefox'
        : /Safari\//.test(ua)
          ? 'Safari'
          : '浏览器';
  const os = /Windows/.test(ua)
    ? 'Windows'
    : /Android/.test(ua)
      ? 'Android'
      : /iPhone|iPad/.test(ua)
        ? 'iOS'
        : /Macintosh/.test(ua)
          ? 'macOS'
          : '';
  const login = {
    at: Date.now(),
    device: [browser, os].filter(Boolean).join(' · '),
  };
  try {
    updateLocalProfile(account, {
      logins: [login, ...readLocalProfile(account).logins].slice(0, 10),
    });
  } catch {
    // A storage error in optional login history must not prevent sign-in.
  }
}
