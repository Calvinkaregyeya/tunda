import { MigrationInterface, QueryRunner } from "typeorm";

export class CreateProcurements1796939046917 implements MigrationInterface {
    name = 'CreateProcurements1796939046917'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE \`procurements\` (\`id\` varchar(36) NOT NULL, \`shopId\` varchar(36) NOT NULL, \`stockItemId\` varchar(36) NOT NULL, \`quantity\` decimal(18,2) NOT NULL, \`unitCost\` decimal(18,2) NOT NULL, \`totalCost\` decimal(18,2) NOT NULL, \`supplier\` varchar(160) NULL, \`createdAt\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6), INDEX \`idx_procurements_shop_created\` (\`shopId\`, \`createdAt\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`);
        await queryRunner.query(`ALTER TABLE \`procurements\` ADD CONSTRAINT \`FK_cac9410873828289294464612e0\` FOREIGN KEY (\`shopId\`) REFERENCES \`shops\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE \`procurements\` ADD CONSTRAINT \`FK_ab92a522cd9b210bf00a32d0e6f\` FOREIGN KEY (\`stockItemId\`) REFERENCES \`stock_items\`(\`id\`) ON DELETE RESTRICT ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE \`procurements\` DROP FOREIGN KEY \`FK_ab92a522cd9b210bf00a32d0e6f\``);
        await queryRunner.query(`ALTER TABLE \`procurements\` DROP FOREIGN KEY \`FK_cac9410873828289294464612e0\``);
        await queryRunner.query(`DROP INDEX \`idx_procurements_shop_created\` ON \`procurements\``);
        await queryRunner.query(`DROP TABLE \`procurements\``);
    }

}
