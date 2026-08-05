# Guia de Implantação Simplificado (Hostinger + Docker)

Para facilitar **ao máximo** a sua vida e evitar configurações complexas de servidores, eu criei uma arquitetura baseada em **Docker**. Com o Docker, todo o sistema (Banco de Dados, Backend, Frontend e WhatsApp) é instalado e configurado automaticamente com um único comando.

Siga os passos abaixo:

## 1. Contratação e Preparação na Hostinger

1. Adquira um plano **VPS (Virtual Private Server)** na Hostinger (o plano KVM 2 já é suficiente).
2. Durante a configuração inicial do VPS no painel da Hostinger, escolha o Sistema Operacional:
   👉 **Ubuntu 22.04 (ou 24.04) com DOCKER** (A Hostinger possui um template "Application" que já vem com o Docker pré-instalado).
3. Após a instalação, copie o **Endereço IP** do seu VPS e a senha de root.

## 2. Enviando os Arquivos para o Servidor

Você precisará transferir os arquivos do GestorJet do seu computador para o servidor. 
A forma mais fácil de fazer isso visualmente é usando o programa **FileZilla**:
1. Baixe e instale o [FileZilla Client](https://filezilla-project.org/).
2. Conecte-se ao seu servidor preenchendo:
   - **Host:** sftp://IP_DO_SEU_SERVIDOR
   - **User:** root
   - **Password:** Sua senha do VPS
   - **Port:** 22
3. Do lado direito (Servidor), navegue até a pasta `/root`.
4. Do lado esquerdo (Seu Computador), encontre a pasta do **GestorJet**.
5. Arraste todos os arquivos do GestorJet para o lado direito. 
   *(⚠️ IMPORTANTE: **NÃO envie** a pasta `node_modules` de nenhum diretório, nem a `whatsapp_sessions`. O Docker vai criar tudo do zero lá dentro).*

## 3. Subindo o Sistema Inteiro (O Passo Mágico)

Agora que os arquivos estão no servidor, você só precisa digitar um comando.
Abra o **Terminal/Console** do seu servidor na Hostinger (ou via SSH) e digite:

```bash
cd /root/GestorJet
docker compose -f docker-compose.prod.yml up -d --build
```

**O que esse comando faz?**
Ele vai ler os arquivos `Dockerfile` e o `docker-compose.prod.yml` que eu acabei de criar para você. Ele vai baixar o PostgreSQL automaticamente, instalar o Node.js, compilar o Backend, o Frontend e o WhatsApp Service, ligar as redes entre eles e colocá-los no ar para rodar 24h por dia. Tudo sozinho!

Isso deve levar uns 5 a 10 minutos.

## 4. Acessando o Sistema

Quando o comando terminar, o seu sistema estará no ar!

- **Seu Painel Frontend:** Acesse pelo navegador digitando o IP do seu servidor: `http://IP_DO_SEU_SERVIDOR` (a porta padrão é a 80).
- Se você comprar um Domínio na Hostinger, basta apontar o **DNS (Registro A)** do domínio para o IP do seu servidor, e o sistema responderá diretamente pelo seu site (ex: `http://meusistema.com.br`).

> [!TIP]
> Caso precise reiniciar o sistema no futuro, basta digitar:
> `docker compose -f docker-compose.prod.yml restart`
> 
> Caso precise ver se deu algum erro, veja os logs com:
> `docker compose -f docker-compose.prod.yml logs -f`

E é isso! Muito mais simples e não exige conhecimentos profundos de programação ou Linux. Se tiver dúvidas, estou por aqui!
