import { App } from './App.jsx';
import { Icon } from './ui/index.jsx';

export const inject = ['slots', 'locale', 'layout', 'connection'];

export function apply(ctx) {
  ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({ name: 'sidebar.panellist', id: 'job-workbench', order: 15, label: () => '求职工作台' }, props => <Icon name="bag" size={props.size || 20} />));
  ctx.slots.inject('main', () => ctx.slots.register({ name: 'main', key: 'job-workbench' }, () => <App ctx={ctx} />));
}
