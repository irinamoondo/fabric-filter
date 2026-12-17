import { resolveAdapter } from './adapters/registry';
import { FabricFilterController } from './controller';

function boot(): void {
  // Prevent double initialization if injected more than once
  if ((window as unknown as { __FABRIC_FILTER_ACTIVE__?: boolean }).__FABRIC_FILTER_ACTIVE__) {
    return;
  }

  const adapter = resolveAdapter();
  if (!adapter) return;

  (window as unknown as { __FABRIC_FILTER_ACTIVE__?: boolean }).__FABRIC_FILTER_ACTIVE__ = true;
  const controller = new FabricFilterController(adapter);
  controller.start();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot, { once: true });
} else {
  boot();
}
