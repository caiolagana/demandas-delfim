import { Component } from '@angular/core';

// MINUTA: o texto precisa ser validado pela prefeitura antes da publicação.
@Component({
  selector: 'app-privacidade',
  template: `
    <h1>Termos de uso e privacidade</h1>
    <p><strong>Minuta, sujeita à validação da prefeitura.</strong></p>
    <h2>Para que serve</h2>
    <p>
      Este aplicativo recebe demandas da população e dos vereadores e mostra o andamento de cada
      uma.
    </p>
    <h2>O que os outros usuários veem</h2>
    <p>
      Depois de registrada, a demanda fica visível às pessoas com conta no aplicativo: seu nome, a
      descrição, o bairro, a localização no mapa e as fotos. Rascunhos só você vê. Seu e-mail e
      telefone não aparecem para os outros cidadãos.
    </p>
    <h2>Dados que guardamos</h2>
    <p>
      Nome, e-mail, telefone, data do aceite destes termos e as demandas que você registrar. Eles
      são usados para identificar o autor, tratar a demanda e avisar sobre o andamento. Se você
      ativar as notificações, guardamos também um código do seu aparelho, apagado quando você as
      desativa ou sai. O app usa serviços do Google para funcionar e para se proteger de acessos
      automatizados.
    </p>
    <h2>Onde os dados ficam</h2>
    <p>
      Os dados ficam em servidores do Google. O cadastro e as demandas são guardados no Brasil, em
      São Paulo. As fotos são guardadas nos Estados Unidos, onde também são tratados os dados de
      login, como o e-mail.
    </p>
    <h2>Seus cuidados</h2>
    <p>
      Não inclua rostos, placas de veículos nem dados pessoais de terceiros nas fotos e na
      descrição. Não registre informações falsas.
    </p>
    <h2>Seus direitos</h2>
    <p>
      Na tela de perfil, você pode corrigir seus dados e excluir sua conta. Na exclusão, seus dados
      e rascunhos são apagados, e as demandas registradas continuam no sistema sem o seu nome. O
      nome de vereadores e servidores é mantido no que fizeram no exercício do cargo. Para outras
      solicitações, procure a prefeitura.
    </p>
  `,
  styles: `
    h2 {
      margin: 24px 0 0;
      font-size: 1.125rem;
    }
    p {
      margin: 8px 0 0;
    }
  `,
})
export class Privacidade {}
