import { PLANS, type PlanDefinition } from '../core/Plan';

export class GetPlans {
  async run(): Promise<PlanDefinition[]> {
    return [PLANS.FREE, PLANS.PREMIUM];
  }
}
