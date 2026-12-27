import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsIn, IsInt } from 'class-validator';

export class CreateRoundsDto {
  @ApiProperty({
    example: 3,
    enum: [1, 3, 5, 7],
    description:
      'Quantidade total desejada de rounds para a batalha. Deve ser 1, 3, 5 ou 7. Rounds existentes serão preservados e somente os faltantes serão criados.',
  })
  @Type(() => Number)
  @IsInt()
  @IsIn([1, 3, 5, 7])
  quantity!: number;
}
