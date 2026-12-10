import { MigrationInterface, QueryRunner } from "typeorm";

export class CreateStockItems1796938972660 implements MigrationInterface {
    name = 'CreateStockItems1796938972660'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE \`stock_items\` (\`id\` varchar(36) NOT NULL, \`shopId\` varchar(36) NOT NULL, \`sku\` varchar(64) NOT NULL, \`name\` varchar(160) NOT NULL, \`sellingPrice\` decimal(18,2) NOT NULL, \`quantity\` decimal(18,2) NOT NULL DEFAULT '0.00', \`createdAt\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6), \`updatedAt\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6), UNIQUE INDEX \`uq_stock_items_shop_sku\` (\`shopId\`, \`sku\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`);
        await queryRunner.query(`ALTER TABLE \`stock_items\` ADD CONSTRAINT \`FK_c0b1fba9441a1d28589d7366257\` FOREIGN KEY (\`shopId\`) REFERENCES \`shops\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE \`stock_items\` DROP FOREIGN KEY \`FK_c0b1fba9441a1d28589d7366257\``);
        await queryRunner.query(`DROP INDEX \`uq_stock_items_shop_sku\` ON \`stock_items\``);
        await queryRunner.query(`DROP TABLE \`stock_items\``);
    }

}
