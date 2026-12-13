import { ValidateBy } from 'class-validator';
import { isPositiveBigintId } from '../branches/branch.dto.js';
import { ACCOUNT_BRANCH_FIELD_CODE } from './account-branch.errors.js';

export class AccountBranchDto {
  @ValidateBy({
    name: 'isBranchId',
    validator: {
      validate: isPositiveBigintId,
      defaultMessage: () => ACCOUNT_BRANCH_FIELD_CODE,
    },
  })
  chiNhanhId!: string;
}
