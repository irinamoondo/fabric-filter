import { CosAdapter } from './cos';
import { BananaRepublicAdapter, GapAdapter } from './gap';
import { HmAdapter } from './hm';
import {
  BershkaAdapter,
  PullAndBearAdapter,
  StradivariusAdapter,
} from './inditexBrands';
import { MangoAdapter } from './mango';
import { MassimoDuttiAdapter } from './massimoDutti';
import type { StoreAdapter } from './types';
import { UniqloAdapter } from './uniqlo';
import { ZaraAdapter } from './zara';

/**
 * 10 major US & Spain/EU retailers (Banana Republic & Gap both supported under Gap Inc.).
 */
const ADAPTERS: StoreAdapter[] = [
  new ZaraAdapter(),
  new MassimoDuttiAdapter(),
  new MangoAdapter(),
  new HmAdapter(),
  new UniqloAdapter(),
  new CosAdapter(),
  new PullAndBearAdapter(),
  new BershkaAdapter(),
  new StradivariusAdapter(),
  new BananaRepublicAdapter(),
  new GapAdapter(),
];

export function resolveAdapter(url: URL = new URL(window.location.href)): StoreAdapter | null {
  return ADAPTERS.find((adapter) => adapter.matches(url)) ?? null;
}
