/** Items waiting for the owner. They project original records; a reminder never changes those. */
export function createTodayController({ callHost, render }) {
  const state = { loaded: false, error: '', items: [], environment: 'live' };
  /** Materials and accounts belong to no environment and always show. */
  const visible = () => state.items.filter(item => !item.environment || item.environment === state.environment);

  async function load() {
    try { Object.assign(state, { items: await callHost('today/list', {}), error: '', loaded: true }); }
    catch (error) { state.error = error.message; }
    render();
  }

  return {
    state, load,
    pending: () => visible().filter(item => !item.deferred),
    later: () => visible().filter(item => item.deferred),
    setEnvironment(environment) { state.environment = environment; render(); },
    async defer(item) {
      try { Object.assign(state, { items: await callHost('today/remind', { key: item.key, basis: item.basis, deferred: !item.deferred }), error: '' }); }
      catch (error) { state.error = error.message; }
      render();
    },
  };
}
