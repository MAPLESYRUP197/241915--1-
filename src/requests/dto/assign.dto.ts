import { IsInt, Min } from 'class-validator';

export class AssignDto {
  @IsInt()
  @Min(1)
  technicianId: number;
}
