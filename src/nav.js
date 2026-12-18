export const NAV_GROUPS = [
  {
    label: 'Monitor',
    items: [
      { id: 'location', label: 'Live location', icon: 'pin' },
      { id: 'camera', label: 'Live camera', icon: 'camera' },
    ],
  },
  {
    label: 'Media',
    items: [
      { id: 'photos', label: 'Photos', icon: 'image' },
      { id: 'files', label: 'Files & media', icon: 'folder' },
    ],
  },
  {
    label: 'Calls & messages',
    items: [
      { id: 'calllogs', label: 'Call logs', icon: 'phone' },
      { id: 'recordings', label: 'Call recordings', icon: 'music' },
      { id: 'liveaudio', label: 'Live audio & calls', icon: 'mic' },
      { id: 'sms', label: 'SMS', icon: 'message' },
      { id: 'notifications', label: 'Notifications', icon: 'bell' },
    ],
  },
  {
    label: 'Insights',
    items: [
      { id: 'usage', label: 'App usage', icon: 'chart' },
      { id: 'alerts', label: 'Alerts', icon: 'info' },
    ],
  },
];

export const TAB_META = {
  location: { title: 'Live location', subtitle: 'Real-time GPS tracking and route history' },
  camera: { title: 'Live camera', subtitle: 'Front and back camera live view, photos and videos' },
  photos: { title: 'Photos', subtitle: 'Gallery backed up from the phone' },
  files: { title: 'Files & media', subtitle: 'Browse the phone, play music and view media' },
  calllogs: { title: 'Call logs', subtitle: 'Recent incoming, outgoing and missed calls' },
  recordings: { title: 'Call recordings', subtitle: 'Listen and download recorded calls' },
  liveaudio: { title: 'Live audio & calls', subtitle: 'Hear live microphone and call audio' },
  sms: { title: 'SMS', subtitle: 'Synced text messages' },
  notifications: { title: 'Notifications', subtitle: 'Phone app notifications in real time' },
  usage: { title: 'App usage', subtitle: 'Daily screen time by app' },
  alerts: { title: 'Alerts', subtitle: 'GPS, internet and device status changes' },
};
