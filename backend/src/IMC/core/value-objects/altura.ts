import { Result } from '../../../shared/result';
import { AlturaInvalidaError } from '../errors/AlturaInvalidError';

export class Altura {
  public readonly value: number;

  private constructor(value: number) {
    this.value = value;
  }

  public static create(value: number): Result<Altura, AlturaInvalidaError> {
    if (value < 25 || value > 250) {
      return Result.fail(
        new AlturaInvalidaError('La altura debe estar entre 25 y 250 cm'),
      );
    }
    return Result.ok(new Altura(value));
  }
}
