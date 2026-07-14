import { HealthController } from './health.controller';

describe('HealthController', () => {
  it('reports an ok liveness status', () => {
    const controller = new HealthController();

    expect(controller.check()).toEqual({
      status: 'ok',
      name: 'Persona',
      version: 'v1',
    });
  });
});
