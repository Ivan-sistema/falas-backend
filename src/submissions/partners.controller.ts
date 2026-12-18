import { Controller, Get } from '@nestjs/common';
import { SubmissionsService } from './submissions.service.js';

@Controller('partners')
export class PartnersController {
  constructor(private readonly submissions: SubmissionsService) {}

  @Get()
  findActivePartners() {
    return this.submissions.findActivePartners();
  }
}
