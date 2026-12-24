export function isNotificationSupported(): boolean {
  return typeof window !== 'undefined' && 'Notification' in window;
}

export function getNotificationPermission(): NotificationPermission | 'unsupported' {
  if (!isNotificationSupported()) return 'unsupported';
  return Notification.permission;
}

export async function requestNotificationPermission(): Promise<NotificationPermission | 'unsupported'> {
  if (!isNotificationSupported()) return 'unsupported';
  return Notification.requestPermission();
}

export function sendScheduleNotification(options: {
  title: string;
  body: string;
  launchUrl?: string;
}): boolean {
  if (!isNotificationSupported() || Notification.permission !== 'granted') {
    return false;
  }

  const notification = new Notification(options.title, {
    body: options.body,
    icon: '/pwa-icon.svg',
    badge: '/favicon.svg',
    tag: `zivy-rozvrh-${Date.now()}`,
  });

  notification.onclick = () => {
    window.focus();
    if (options.launchUrl) {
      window.open(options.launchUrl, '_blank', 'noopener,noreferrer');
    }
    notification.close();
  };

  return true;
}
