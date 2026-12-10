import { MigrationInterface, QueryRunner } from "typeorm";

export class CreateShops1796938930347 implements MigrationInterface {
    name = 'CreateShops1796938930347'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE \`shops\` (\`id\` varchar(36) NOT NULL, \`name\` varchar(120) NOT NULL, \`createdAt\` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6), PRIMARY KEY (\`id\`)) ENGINE=InnoDB`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP TABLE \`shops\``);
    }

}
