import { MigrationInterface, QueryRunner } from "typeorm";

export class CreateSales1796939168230 implements MigrationInterface {
    name = 'CreateSales1796939168230'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE \`sales\` (\`id\` varchar(36) NOT NULL, \`shopId\` varchar(36) NOT NULL, \`type\` varchar(16) NOT NULL, \`total\` decimal(18,2) NOT NULL DEFAULT '0.00', \`amountPaid\` decimal(18,2) NOT NULL DEFAULT '0.00', \`createdAt\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6), INDEX \`idx_sales_shop_created\` (\`shopId\`, \`createdAt\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`);
        await queryRunner.query(`CREATE TABLE \`sale_stock_items\` (\`id\` varchar(36) NOT NULL, \`saleId\` varchar(36) NOT NULL, \`stockItemId\` varchar(36) NOT NULL, \`quantity\` decimal(18,2) NOT NULL, \`price\` decimal(18,2) NOT NULL, \`lineTotal\` decimal(18,2) NOT NULL, PRIMARY KEY (\`id\`)) ENGINE=InnoDB`);
        await queryRunner.query(`ALTER TABLE \`sales\` ADD CONSTRAINT \`FK_0203ae06da02dae46f7eb2861b9\` FOREIGN KEY (\`shopId\`) REFERENCES \`shops\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE \`sale_stock_items\` ADD CONSTRAINT \`FK_4fa9fd664c55638fd0981f8d5b9\` FOREIGN KEY (\`saleId\`) REFERENCES \`sales\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE \`sale_stock_items\` ADD CONSTRAINT \`FK_8af99d7f0c87a2f24e8131bd91d\` FOREIGN KEY (\`stockItemId\`) REFERENCES \`stock_items\`(\`id\`) ON DELETE RESTRICT ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE \`sale_stock_items\` DROP FOREIGN KEY \`FK_8af99d7f0c87a2f24e8131bd91d\``);
        await queryRunner.query(`ALTER TABLE \`sale_stock_items\` DROP FOREIGN KEY \`FK_4fa9fd664c55638fd0981f8d5b9\``);
        await queryRunner.query(`ALTER TABLE \`sales\` DROP FOREIGN KEY \`FK_0203ae06da02dae46f7eb2861b9\``);
        await queryRunner.query(`DROP TABLE \`sale_stock_items\``);
        await queryRunner.query(`DROP INDEX \`idx_sales_shop_created\` ON \`sales\``);
        await queryRunner.query(`DROP TABLE \`sales\``);
    }

}
