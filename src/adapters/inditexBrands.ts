import { InditexBrandAdapter } from './inditexBase';

export class PullAndBearAdapter extends InditexBrandAdapter {
  constructor() {
    super({
      id: 'pullandbear',
      displayName: 'Pull&Bear',
      hostnameRegex: /(^|\.)pullandbear\.com$/i,
    });
  }
}

export class BershkaAdapter extends InditexBrandAdapter {
  constructor() {
    super({
      id: 'bershka',
      displayName: 'Bershka',
      hostnameRegex: /(^|\.)bershka\.com$/i,
    });
  }
}

export class StradivariusAdapter extends InditexBrandAdapter {
  constructor() {
    super({
      id: 'stradivarius',
      displayName: 'Stradivarius',
      hostnameRegex: /(^|\.)stradivarius\.com$/i,
    });
  }
}
