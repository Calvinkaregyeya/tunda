import { MigrationInterface, QueryRunner } from "typeorm";

export class AddUsersAndShopOwners1797166687024 implements MigrationInterface {
    name = 'AddUsersAndShopOwners1797166687024'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE \`users\` (\`id\` varchar(36) NOT NULL, \`email\` varchar(254) NOT NULL, \`name\` varchar(160) NOT NULL, \`passwordHash\` varchar(255) NOT NULL, \`createdAt\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6), UNIQUE INDEX \`uq_users_email\` (\`email\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`);
        await queryRunner.query(`CREATE TABLE \`user_shops\` (\`id\` varchar(36) NOT NULL, \`shopId\` varchar(36) NOT NULL, \`userId\` varchar(36) NOT NULL, \`createdAt\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6), UNIQUE INDEX \`uq_user_shops_user_shop\` (\`userId\`, \`shopId\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`);
        await queryRunner.query(`ALTER TABLE \`user_shops\` ADD CONSTRAINT \`FK_977bab94ee2c7cc34346e672f1d\` FOREIGN KEY (\`shopId\`) REFERENCES \`shops\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE \`user_shops\` ADD CONSTRAINT \`FK_dca6d235e75c396497c573eac15\` FOREIGN KEY (\`userId\`) REFERENCES \`users\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE \`user_shops\` DROP FOREIGN KEY \`FK_dca6d235e75c396497c573eac15\``);
        await queryRunner.query(`ALTER TABLE \`user_shops\` DROP FOREIGN KEY \`FK_977bab94ee2c7cc34346e672f1d\``);
        await queryRunner.query(`DROP INDEX \`uq_user_shops_user_shop\` ON \`user_shops\``);
        await queryRunner.query(`DROP TABLE \`user_shops\``);
        await queryRunner.query(`DROP INDEX \`uq_users_email\` ON \`users\``);
        await queryRunner.query(`DROP TABLE \`users\``);
    }

}
