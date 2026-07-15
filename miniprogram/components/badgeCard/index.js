Component({
  properties: {
    badge: {
      type: Object,
      value: {
        id: '',
        name: '',
        icon: '🏆',
        description: '',
        category: '',
        unlocked: false,
        progress: '0/1'
      }
    }
  }
});
