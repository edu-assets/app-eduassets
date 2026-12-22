import { montar } from '../../shared/react/montar.js';
import { DashboardPainel } from './DashboardPainel.js';

export function initDashboard(): void {
    montar('panel-dashboard', DashboardPainel);
}
