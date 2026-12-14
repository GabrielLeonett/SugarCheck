import { Result } from '../../../shared/result';
import { PesoInvalidoError } from '../errors/PesocInvalidError';

export class Peso {
  public readonly value: number;

  private constructor(value: number) {
    this.value = value;
  }

  public static create(value: number): Result<Peso, PesoInvalidoError> {
    if (value < 0.2 || value > 500) {
      return Result.fail(
        new PesoInvalidoError('El peso debe estar entre 0,20 y 500 kg'),
      );
    }
    return Result.ok(new Peso(value));
  }
}
